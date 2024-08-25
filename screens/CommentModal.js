import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, FlatList, Image } from 'react-native';
import { collection, doc, setDoc, serverTimestamp, query, getDocs, getDoc } from 'firebase/firestore';
import { firestore, auth } from '../firebaseConfig';

const CommentModal = ({ visible, onClose, postId }) => {
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState([]);

  useEffect(() => {
    const fetchComments = async () => {
      try {
        const commentsRef = collection(firestore, `posts/${postId}/comments`);
        const q = query(commentsRef);
        const querySnapshot = await getDocs(q);

        const commentsData = await Promise.all(
          querySnapshot.docs.map(async (docSnap) => {
            const data = docSnap.data();
            let profileImageUrl = '';

            if (data.profileImage) {
              // Log the profileImage URL
              console.log('Profile Image Field:', data.profileImage);

              // Construct the full URL using the profileImage value
              profileImageUrl = data.profileImage;

              // Log the constructed URL
              console.log('Constructed Profile Image URL:', profileImageUrl);
            }

            return {
              id: docSnap.id,
              displayName: data.displayName || '', // Ensure displayName is an empty string if not provided
              text: data.text || '',
              profileImage: profileImageUrl,
              createdAt: data.createdAt ? new Date(data.createdAt.seconds * 1000).toLocaleString() : 'Just now',
            };
          })
        );

        // Filter out comments with empty displayName
        const filteredComments = commentsData.filter(comment => comment.displayName.trim() !== '');

        setComments(filteredComments);
      } catch (error) {
        console.error('Error fetching comments:', error);
      }
    };

    fetchComments();
  }, [postId]);

  const handleSubmit = async () => {
    if (comment.trim()) {
      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          console.error('No user is currently logged in.');
          return;
        }

        const userDocRef = doc(firestore, 'users', currentUser.email);
        const userSnapshot = await getDoc(userDocRef);
        if (!userSnapshot.exists()) {
          console.error('User profile does not exist.');
          return;
        }

        const userData = userSnapshot.data();
        console.log('User Data:', userData); // Log the user data

        const commentsRef = collection(firestore, `posts/${postId}/comments`);
        const newCommentRef = doc(commentsRef);

        await setDoc(newCommentRef, {
          text: comment,
          createdAt: serverTimestamp(),
          displayName: userData.displayName || '', // Ensure displayName is not empty
          profileImage: userData.photoURL || '', // Use photoURL field for the profile image
        });

        setComment('');
        onClose();
      } catch (error) {
        console.error('Error adding comment:', error);
      }
    }
  };

  const renderComment = ({ item }) => (
    <View style={styles.commentContainer}>
      <View style={styles.commentHeader}>
        {item.profileImage ? (
          <Image
            source={{ uri: item.profileImage }}
            style={styles.profileImage}
            onError={(error) => console.error('Image Load Error:', error.nativeEvent.error)}
          />
        ) : (
          <View style={styles.profileImagePlaceholder} />
        )}
        <Text style={styles.commentAuthor}>{item.displayName || 'Anonymous'}</Text>
      </View>
      <Text style={styles.commentText}>{item.text}</Text>
      <Text style={styles.commentTime}>{item.createdAt}</Text>
    </View>
  );

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <FlatList
            data={comments}
            renderItem={renderComment}
            keyExtractor={(item) => item.id}
            style={styles.commentList}
          />
          <TextInput
            style={styles.textInput}
            placeholder="Add a comment..."
            value={comment}
            onChangeText={setComment}
          />
          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
            <Text style={styles.submitText}>Submit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    width: '80%',
  },
  textInput: {
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 5,
    padding: 10,
    marginBottom: 10,
  },
  submitButton: {
    backgroundColor: '#E0C55B',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  submitText: {
    color: '#000',
    fontWeight: 'bold',
  },
  closeButton: {
    marginTop: 10,
    alignItems: 'center',
  },
  closeText: {
    color: '#007BFF',
  },
  commentList: {
    maxHeight: 300,
  },
  commentContainer: {
    marginBottom: 10,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  profileImagePlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ccc',
    marginRight: 10,
  },
  commentAuthor: {
    fontWeight: 'bold',
  },
  commentText: {
    marginTop: 5,
  },
  commentTime: {
    marginTop: 5,
    color: '#888',
    fontSize: 12,
  },
});

export default CommentModal;
